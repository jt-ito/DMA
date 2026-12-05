import fs from 'fs';
import path from 'path';

const MAX_LOG_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_BACKUP_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export function logAudit(action: string, user: string, ip: string, details: any) {
  try {
    // turbopackIgnore: otherwise the build copies a local audit log into its output
    const dataDir = path.join(/*turbopackIgnore: true*/ process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const logFile = path.join(/*turbopackIgnore: true*/ dataDir, 'audit.log');
    
    // Rotate if over 10MB
    if (fs.existsSync(logFile)) {
      const stats = fs.statSync(logFile);
      if (stats.size > MAX_LOG_SIZE) {
        const backupFile = path.join(/*turbopackIgnore: true*/ dataDir, `audit-${Date.now()}.log`);
        fs.renameSync(logFile, backupFile);
        
        // Retention policy: Keep only the 10 most recent rotated backups
        try {
          const MAX_BACKUPS = 10;
          const files = fs.readdirSync(dataDir)
            .filter(f => f.startsWith('audit-') && f.endsWith('.log'))
            .sort((a, b) => b.localeCompare(a)); // Sort descending (newest first)
            
          // Also drop anything older than 30 days (file name is audit-<epoch ms>.log)
          const cutoff = Date.now() - MAX_BACKUP_AGE_MS;
          const expired = files.filter(f => Number(f.slice(6, -4)) < cutoff);
          new Set([...files.slice(MAX_BACKUPS), ...expired]).forEach(f => fs.unlinkSync(path.join(/*turbopackIgnore: true*/ dataDir, f)));
        } catch (cleanupError) {
          console.error('Failed to cleanup old audit logs:', cleanupError);
        }
      }
    }

    const logEntry = JSON.stringify({
      timestamp: new Date().toISOString(),
      user,
      ip,
      action,
      ...details
    }) + '\n';
    
    fs.appendFileSync(logFile, logEntry, { mode: 0o600 });
    // Ensure permissions are strict even if file already existed
    fs.chmodSync(logFile, 0o600);
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}
