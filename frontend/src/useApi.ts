// Hook gọi API, trả về trạng thái đang tải / dữ liệu / lỗi.
// Khi tham số đổi (deps), tự gọi lại; kết quả của lần gọi cũ bị bỏ qua
// để không ghi đè kết quả mới (ví dụ người dùng bấm đổi tab liên tục).
import { useCallback, useEffect, useState } from 'react';

export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetcher()
      .then(d => { if (active) setData(d); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const retry = useCallback(() => setAttempt(a => a + 1), []);
  return { data, error, loading, retry };
}
