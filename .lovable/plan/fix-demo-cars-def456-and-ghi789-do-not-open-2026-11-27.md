## Fix: demo cars DEF456 and GHI789 do not open

### Cause (confirmed in the browser)
The vehicle page crashes when a service interval has only years and no mileage (e.g. "Bromsvätska – 2 år"). The demo Golf and Tesla each have such an interval; the Volvo does not, which is why it works. The same crash can hit real users who save an interval with only years.

### Fix
In the service interval list on the vehicle page, show only the parts that are set:
- mileage and years: "1 500 mil (15 000 km) / 1 år"
- only years: "2 år"
- only mileage: "1 500 mil (15 000 km)"

### Technical details
- `src/pages/VehicleDetail.tsx` line ~1117: guard `interval.intervalKm` / `intervalYears` against null and build the label from the present parts.
- Verify with the browser that /vehicle/demo-v2 and /vehicle/demo-v3 render without errors.
