import { useState, useEffect, useCallback } from 'react';
import { Notice } from '../types';
import { noticeService } from '../services/noticeService';

export function useNotices() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotices = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await noticeService.getNotices();
      setNotices(data || []);
    } catch (err: any) {
      console.error('Failed to load notices:', err);
      setError(err?.message || 'Failed to load notices');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  return {
    notices,
    loading,
    error,
    refreshNotices: fetchNotices,
  };
}
