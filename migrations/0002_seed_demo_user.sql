-- 0002_seed_demo_user.sql — single demo user
-- Email:    demo@superbrands.test
-- Password: Demo!Pass2026  (bcryptjs cost factor 10)

INSERT OR IGNORE INTO users (id, email, password_hash, created_at)
VALUES (
  '01J0DEM0USERIDPLACEHOLDER01',
  'demo@superbrands.test',
  '$2a$10$L3p723VKdcOQCATrxaaboOL.AjKqYMvJ1EuS.MLWrFI0MZWYS1s/2',
  strftime('%s', 'now')
);
