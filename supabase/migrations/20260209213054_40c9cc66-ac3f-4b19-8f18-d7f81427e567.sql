
-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name TEXT,
  last_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Vehicles table
CREATE TABLE public.vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  registration_number TEXT NOT NULL,
  make TEXT,
  model TEXT,
  year INTEGER,
  current_mileage INTEGER,
  ownership_document_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own vehicles" ON public.vehicles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own vehicles" ON public.vehicles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own vehicles" ON public.vehicles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own vehicles" ON public.vehicles FOR DELETE USING (auth.uid() = user_id);

-- Service entries table
CREATE TABLE public.service_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'service',
  date DATE NOT NULL,
  mileage INTEGER NOT NULL,
  workshop TEXT NOT NULL,
  comments TEXT,
  receipt_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.service_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own service entries" ON public.service_entries FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own service entries" ON public.service_entries FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own service entries" ON public.service_entries FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own service entries" ON public.service_entries FOR DELETE USING (auth.uid() = user_id);

-- Engine oils table
CREATE TABLE public.engine_oils (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  oil_type TEXT NOT NULL,
  volume NUMERIC,
  brand TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.engine_oils ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own engine oils" ON public.engine_oils FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own engine oils" ON public.engine_oils FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own engine oils" ON public.engine_oils FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own engine oils" ON public.engine_oils FOR DELETE USING (auth.uid() = user_id);

-- Service intervals table
CREATE TABLE public.service_intervals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id UUID NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  interval_km INTEGER,
  interval_years INTEGER,
  service_type TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.service_intervals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own service intervals" ON public.service_intervals FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own service intervals" ON public.service_intervals FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own service intervals" ON public.service_intervals FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own service intervals" ON public.service_intervals FOR DELETE USING (auth.uid() = user_id);

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_vehicles_updated_at BEFORE UPDATE ON public.vehicles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_service_entries_updated_at BEFORE UPDATE ON public.service_entries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_engine_oils_updated_at BEFORE UPDATE ON public.engine_oils FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_service_intervals_updated_at BEFORE UPDATE ON public.service_intervals FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('receipts', 'receipts', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('vehicle-specs', 'vehicle-specs', true);

-- Storage policies: vehicle-specs (public read)
CREATE POLICY "Public read vehicle-specs" ON storage.objects FOR SELECT USING (bucket_id = 'vehicle-specs');
CREATE POLICY "Auth users upload vehicle-specs" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'vehicle-specs' AND auth.role() = 'authenticated');

-- Storage policies: receipts (owner only)
CREATE POLICY "Users can view own receipts" ON storage.objects FOR SELECT USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can upload own receipts" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can update own receipts" ON storage.objects FOR UPDATE USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can delete own receipts" ON storage.objects FOR DELETE USING (bucket_id = 'receipts' AND auth.uid()::text = (storage.foldername(name))[1]);
