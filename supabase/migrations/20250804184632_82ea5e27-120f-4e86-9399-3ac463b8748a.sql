-- Add current_mileage column to vehicles table
ALTER TABLE public.vehicles 
ADD COLUMN current_mileage integer;