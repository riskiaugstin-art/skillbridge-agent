www.sumuhun.my.id {
 redir https://sumuhun.my.id{uri} permanent
}
sumuhun.my.id {
 root * /srv
 encode zstd gzip
 header {
  X-Content-Type-Options nosniff
  X-Frame-Options DENY
  Referrer-Policy strict-origin-when-cross-origin
  -Server
 }
 redir /demo.html /demo 302
 @account path /demo /demo/ /juri /api/agent/run /api/agent/approvals/*/decision /auth /auth/ /dashboard /dashboard/* /api/auth/register /api/auth/verify-email /api/auth/resend-code /api/auth/forgot-password /api/auth/reset-password /api/auth/login /api/auth/logout /api/auth/google /api/auth/profile /api/community /api/community/live /api/campus /api/study/documents /api/study/document /api/study/progress /api/study/quiz /api/study/grade /api/roadmap
 handle @account {
  request_body {
   max_size 2MB
  }
  reverse_proxy sumuhun-smk:3000 {
   header_up X-Forwarded-For {remote_host}
  }
 }
 handle /api/study/upload {
  request_body {
   max_size 22MB
  }
  reverse_proxy sumuhun-smk:3000 {
   header_up X-Forwarded-For {remote_host}
  }
 }
 handle {
  @blocked not method GET HEAD
  respond @blocked 405
  
  
  file_server
 }
}



