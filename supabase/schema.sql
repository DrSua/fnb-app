-- =====================================================================
-- FnB App — Schema Supabase miễn phí (Free Tier) để đồng bộ thời gian thực
-- Chạy 1 lần duy nhất trong Supabase Dashboard -> SQL Editor -> New Query
-- (Thuần tạo mới, an toàn để chạy lại nhiều lần, không có lệnh DROP)
-- =====================================================================

-- 1. Bảng lưu trạng thái dữ liệu của từng quán (workspace_code) theo mô hình kinh doanh
CREATE TABLE IF NOT EXISTS public.fnb_store_states (
  workspace_code TEXT NOT NULL,
  model_id TEXT NOT NULL,
  state_json JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_code, model_id)
);

-- 2. Bảng lưu đơn gọi món từ QR bàn theo thời gian thực (quét từ 4G/5G vẫn về quầy)
CREATE TABLE IF NOT EXISTS public.fnb_qr_requests (
  id TEXT PRIMARY KEY,
  workspace_code TEXT NOT NULL,
  model_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  payload_json JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fnb_qr_requests_ws_model_created
  ON public.fnb_qr_requests (workspace_code, model_id, created_at DESC);

-- 3. Cấp quyền Data API cho role anon/authenticated (luôn đi kèm RLS bên dưới)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fnb_store_states TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.fnb_qr_requests TO anon, authenticated;

-- 4. Bật RLS (Row Level Security)
-- LƯU Ý BẢO MẬT: Chính sách bên dưới cho phép anon/publishable key đọc/ghi trong giai đoạn chạy thử (trial).
-- Trước khi thương mại hóa (SaaS nhiều quán trả phí), anh PHẢI bật Supabase Auth
-- và siết policy theo `auth.uid()` / bảng thành viên quán để tránh lộ hoặc sửa chéo dữ liệu!
ALTER TABLE public.fnb_store_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fnb_qr_requests ENABLE ROW LEVEL SECURITY;

-- 5. Tạo policy chạy thử và bật Supabase Realtime (an toàn khi chạy lại nhiều lần)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'fnb_store_states' AND policyname = 'trial_fnb_store_states_all'
  ) THEN
    CREATE POLICY "trial_fnb_store_states_all"
      ON public.fnb_store_states
      FOR ALL
      TO anon, authenticated
      USING (TRUE)
      WITH CHECK (TRUE);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'fnb_qr_requests' AND policyname = 'trial_fnb_qr_requests_all'
  ) THEN
    CREATE POLICY "trial_fnb_qr_requests_all"
      ON public.fnb_qr_requests
      FOR ALL
      TO anon, authenticated
      USING (TRUE)
      WITH CHECK (TRUE);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'fnb_store_states'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fnb_store_states;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'fnb_qr_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.fnb_qr_requests;
  END IF;
END $$;
