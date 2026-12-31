#!/usr/bin/env bash
# Idempotent host setup (runbook sections 2-4). Run as root AFTER the deploy user
# exists with a working SSH key, and after testing the provider console.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

apt-get update && apt-get full-upgrade -y
apt-get install -y sudo ufw curl git unzip htop ncdu rsync ca-certificates gnupg restic fail2ban unattended-upgrades apache2-utils iptables
hostnamectl set-hostname astex-prod
timedatectl set-timezone UTC

install -m 644 "$here/sshd-00-hardening.conf" /etc/ssh/sshd_config.d/00-hardening.conf
sshd -t && systemctl restart ssh

ufw default deny incoming; ufw default allow outgoing
ufw allow OpenSSH; ufw allow 80/tcp; ufw allow 443/tcp
ufw --force enable
systemctl enable --now fail2ban

if ! grep -q /swapfile < <(swapon --show); then
  fallocate -l 2G /swapfile; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf; sysctl --system >/dev/null

if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  . /etc/os-release   # ID is ubuntu or debian: Docker has one repository per distribution
  curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
install -m 644 "$here/docker-daemon.json" /etc/docker/daemon.json
systemctl restart docker
usermod -aG docker deploy

mkdir -p /opt/astex/{postgres/init,nginx/certs,nginx/extra,bin} /var/backups/astex
# Files the stack bind-mounts; deploys refresh them, but the first `docker compose up` needs them here
install -m 755 "$here/../postgres/init/01-init.sh" /opt/astex/postgres/init/01-init.sh
install -m 750 "$here/bin/deploy.sh" "$here/bin/backup.sh" "$here/bin/cloudflare-ips.sh" /opt/astex/bin/
chown -R deploy:deploy /opt/astex

# Cloudflare real-IP config + 80/443 allowlist: now, at every boot (iptables rules are not persistent), weekly
install -m 644 "$here/astex-cloudflare.service" /etc/systemd/system/astex-cloudflare.service
systemctl daemon-reload
systemctl enable astex-cloudflare.service
/opt/astex/bin/cloudflare-ips.sh

# Nightly backup (needs /root/.astex-backup.env and /root/.restic-pass, runbook section 11) and weekly IP refresh
cat > /etc/cron.d/astex <<'CRON'
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
30 2 * * * root /opt/astex/bin/backup.sh >> /var/log/astex-backup.log 2>&1
15 4 * * 1 root /opt/astex/bin/cloudflare-ips.sh >> /var/log/astex-cloudflare.log 2>&1
CRON
chmod 644 /etc/cron.d/astex

echo "Done. Next: GHCR login as deploy, create .env/api.env, certs, backup credentials (runbook sections 3, 7, 8, 11)."
