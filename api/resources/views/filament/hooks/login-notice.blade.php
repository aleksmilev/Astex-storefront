@if (session('admin_session_expired'))
    <div class="astex-login-notice" role="alert">{{ session('admin_session_expired') }}</div>
@endif
