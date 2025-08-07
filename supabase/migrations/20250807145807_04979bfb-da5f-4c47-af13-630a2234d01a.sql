-- Create service_intervals table
CREATE TABLE public.service_intervals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vehicle_id UUID NOT NULL,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  interval_km INTEGER NOT NULL,
  interval_years INTEGER NOT NULL,
  service_type TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.service_intervals ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own service intervals" 
ON public.service_intervals 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own service intervals" 
ON public.service_intervals 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own service intervals" 
ON public.service_intervals 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own service intervals" 
ON public.service_intervals 
FOR DELETE 
USING (auth.uid() = user_id);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_service_intervals_updated_at
BEFORE UPDATE ON public.service_intervals
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();