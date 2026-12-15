// Log dạng JSON, mỗi dòng một sự kiện, ghi ra stdout/stderr.
// Trên K8s, container runtime thu stdout; Loki/Elasticsearch đọc JSON dễ dàng
// và lọc được theo trường (level, route, status...).
// Quy tắc: KHÔNG ghi dữ liệu cá nhân (SĐT, địa chỉ, tên khách) vào log.
import { config } from './config.ts';

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;

function write(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  if (LEVELS[level] < LEVELS[config.LOG_LEVEL]) return;
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...fields });
  (level === 'error' || level === 'warn' ? process.stderr : process.stdout).write(line + '\n');
}

export const log = {
  debug: (msg: string, f?: Record<string, unknown>) => write('debug', msg, f),
  info: (msg: string, f?: Record<string, unknown>) => write('info', msg, f),
  warn: (msg: string, f?: Record<string, unknown>) => write('warn', msg, f),
  error: (msg: string, f?: Record<string, unknown>) => write('error', msg, f),
};
