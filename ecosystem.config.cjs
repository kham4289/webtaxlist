// Runs the built site (dist/) with `vite preview` under pm2.
// First time:        npm run build && pm2 start ecosystem.config.cjs && pm2 save
// After each update: git pull && npm run build && pm2 restart TAXLIST
module.exports = {
    apps: [
      {
        name: 'TAXLIST',
        script: 'node_modules/vite/bin/vite.js',
        // --strictPort: stop with an error if 7878 is busy, instead of quietly using another port
        args: 'preview --host 0.0.0.0 --port 7878 --strictPort',
        cwd: __dirname,                                             // always run from the project folder
        exec_mode: 'fork',
        instances: 1,
        interpreter: 'node',
      }
    ]
  }
