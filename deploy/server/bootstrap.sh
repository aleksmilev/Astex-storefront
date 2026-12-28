#!/usr/bin/env bash
# Idempotent host setup (runbook sections 2-4). Run as root AFTER the deploy user
# exists with a working SSH key, and after testing the provider console.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"

apt-get update && apt-get full-upgrade -y
apt-get install -y curl git unzip htop ncdu rsync ca-certificates gnupg restic fail2ban unattended-upgrades apache2-utils
hostnamectl set-hostname astex-prod
timedatectl set-timezone UTC

install -m 644 "$here/sshd-00-hardening.conf" /etc/ssh/sshd_config.d/00-hardening.conf
sshd -t && systemctl restart ssh

ufw default deny incoming; ufw default allow outgoing
ufw allow OpenSSH; ufw allow 80/tcp; ufw allow 443/tcp
ufw --force enable
systemctl enable --now fail2ban

if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile; chmod 600 /swapfile; mkswap /swapfile; swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf; sysctl --system >/dev/null

if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
install -m 644 "$here/docker-daemon.json" /etc/docker/daemon.json
systemctl restart docker
usermod -aG docker deploy

mkdir -p /opt/astex/{postgres/init,nginx/certs,nginx/extra,bin} /var/backups/astex
chown -R deploy:deploy /opt/astex
echo "Done. Next: GHCR login as deploy, create .env/api.env, certs (runbook sections 3, 7, 8)."
