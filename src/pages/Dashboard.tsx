import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { AnimatedPage } from "@/components/AnimatedPage";
import { BottomNavigation } from "@/components/BottomNavigation";
import SEO from "@/components/SEO";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  ResponsiveContainer,
} from "recharts";
import {
  Car,
  Wrench,
  Calendar,
  Gauge,
  AlertTriangle,
  CheckCircle,
  Clock,
  ChevronRight,
} from "lucide-react";
import { format, subMonths, differenceInDays, parseISO } from "date-fns";
import { sv } from "date-fns/locale";
import servicebokLogo from "@/assets/servicebok-logo-transparent.png";

const Dashboard = () => {
  const navigate = useNavigate();
  const [showAddVehicle, setShowAddVehicle] = useState(false);

  // Fetch vehicles
  const { data: vehicles = [] } = useQuery({
    queryKey: ["vehicles-dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vehicles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch service entries
  const { data: serviceEntries = [] } = useQuery({
    queryKey: ["service-entries-dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("service_entries")
        .select("*, vehicles(registration_number)")
        .order("date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch service intervals
  const { data: serviceIntervals = [] } = useQuery({
    queryKey: ["service-intervals-dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("service_intervals")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Calculate summary stats
  const summaryStats = useMemo(() => {
    const totalVehicles = vehicles.length;
    const totalServiceEntries = serviceEntries.length;
    const latestService = serviceEntries[0]?.date
      ? format(parseISO(serviceEntries[0].date), "d MMM yyyy", { locale: sv })
      : "Ingen";
    const avgMileage =
      vehicles.length > 0
        ? Math.round(
            vehicles.reduce((sum, v) => sum + (v.current_mileage || 0), 0) /
              vehicles.length
          )
        : 0;

    return { totalVehicles, totalServiceEntries, latestService, avgMileage };
  }, [vehicles, serviceEntries]);

  // Calculate monthly service data for bar chart
  const monthlyData = useMemo(() => {
    const months: { [key: string]: { service: number; repair: number } } = {};
    const now = new Date();

    // Initialize last 6 months
    for (let i = 5; i >= 0; i--) {
      const month = subMonths(now, i);
      const key = format(month, "MMM", { locale: sv });
      months[key] = { service: 0, repair: 0 };
    }

    // Count entries per month
    serviceEntries.forEach((entry) => {
      const date = parseISO(entry.date);
      const monthsDiff = differenceInDays(now, date) / 30;
      if (monthsDiff <= 6) {
        const key = format(date, "MMM", { locale: sv });
        if (months[key]) {
          if (entry.type === "service") {
            months[key].service++;
          } else {
            months[key].repair++;
          }
        }
      }
    });

    return Object.entries(months).map(([name, data]) => ({
      name,
      Service: data.service,
      Reparation: data.repair,
    }));
  }, [serviceEntries]);

  // Calculate service type distribution for pie chart
  const typeDistribution = useMemo(() => {
    const serviceCount = serviceEntries.filter(
      (e) => e.type === "service"
    ).length;
    const repairCount = serviceEntries.filter(
      (e) => e.type === "repair"
    ).length;

    return [
      { name: "Service", value: serviceCount, fill: "hsl(217, 91%, 60%)" },
      { name: "Reparation", value: repairCount, fill: "hsl(45, 93%, 47%)" },
    ];
  }, [serviceEntries]);

  // Calculate mileage over time for line chart
  const mileageData = useMemo(() => {
    const vehicleData: { [vehicleId: string]: { entries: any[]; reg: string } } = {};

    // Group entries by vehicle
    serviceEntries.forEach((entry) => {
      if (!vehicleData[entry.vehicle_id]) {
        const vehicle = vehicles.find((v) => v.id === entry.vehicle_id);
        vehicleData[entry.vehicle_id] = {
          entries: [],
          reg: vehicle?.registration_number || "Okänt",
        };
      }
      vehicleData[entry.vehicle_id].entries.push({
        date: entry.date,
        mileage: entry.mileage,
      });
    });

    // Get last 6 entries per vehicle and format
    const dataPoints: any[] = [];
    Object.entries(vehicleData).forEach(([, data]) => {
      const sorted = data.entries
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .slice(-6);

      sorted.forEach((entry) => {
        const existing = dataPoints.find((d) => d.date === entry.date);
        if (existing) {
          existing[data.reg] = entry.mileage;
        } else {
          dataPoints.push({
            date: format(parseISO(entry.date), "d/M", { locale: sv }),
            [data.reg]: entry.mileage,
          });
        }
      });
    });

    return dataPoints.slice(-10);
  }, [serviceEntries, vehicles]);

  // Calculate upcoming service needs
  const upcomingService = useMemo(() => {
    const items: {
      id: string;
      vehicleId: string;
      registration: string;
      serviceName: string;
      status: "overdue" | "soon" | "ok";
      daysLeft?: number;
      kmLeft?: number;
    }[] = [];

    serviceIntervals.forEach((interval) => {
      const vehicle = vehicles.find((v) => v.id === interval.vehicle_id);
      if (!vehicle) return;

      // Find last service of this type
      const lastService = serviceEntries.find(
        (e) =>
          e.vehicle_id === interval.vehicle_id &&
          e.type === interval.service_type
      );

      let status: "overdue" | "soon" | "ok" = "ok";
      let daysLeft: number | undefined;
      let kmLeft: number | undefined;

      if (lastService) {
        const lastDate = parseISO(lastService.date);
        const daysSinceService = differenceInDays(new Date(), lastDate);
        const intervalDays = interval.interval_years * 365;
        daysLeft = intervalDays - daysSinceService;

        const kmSinceService =
          (vehicle.current_mileage || 0) - lastService.mileage;
        kmLeft = interval.interval_km - kmSinceService;

        if (daysLeft < 0 || kmLeft < 0) {
          status = "overdue";
        } else if (daysLeft < 30 || kmLeft < 1000) {
          status = "soon";
        }
      } else {
        // No service recorded, mark as soon
        status = "soon";
        daysLeft = interval.interval_years * 365;
        kmLeft = interval.interval_km;
      }

      items.push({
        id: interval.id,
        vehicleId: vehicle.id,
        registration: vehicle.registration_number,
        serviceName: interval.name,
        status,
        daysLeft,
        kmLeft,
      });
    });

    // Sort by urgency
    return items.sort((a, b) => {
      const statusOrder = { overdue: 0, soon: 1, ok: 2 };
      return statusOrder[a.status] - statusOrder[b.status];
    });
  }, [serviceIntervals, vehicles, serviceEntries]);

  const chartConfig = {
    Service: {
      label: "Service",
      color: "hsl(217, 91%, 60%)",
    },
    Reparation: {
      label: "Reparation",
      color: "hsl(45, 93%, 47%)",
    },
  };

  const vehicleColors = [
    "hsl(217, 91%, 60%)",
    "hsl(45, 93%, 47%)",
    "hsl(142, 71%, 45%)",
    "hsl(0, 84%, 60%)",
    "hsl(280, 65%, 60%)",
  ];

  const getStatusIcon = (status: "overdue" | "soon" | "ok") => {
    switch (status) {
      case "overdue":
        return <AlertTriangle className="h-4 w-4 text-destructive" />;
      case "soon":
        return <Clock className="h-4 w-4 text-amber-500" />;
      case "ok":
        return <CheckCircle className="h-4 w-4 text-emerald-500" />;
    }
  };

  const getStatusBadge = (status: "overdue" | "soon" | "ok") => {
    switch (status) {
      case "overdue":
        return (
          <Badge variant="destructive" className="text-xs">
            Försenad
          </Badge>
        );
      case "soon":
        return (
          <Badge className="bg-amber-500/20 text-amber-500 hover:bg-amber-500/30 text-xs">
            Snart
          </Badge>
        );
      case "ok":
        return (
          <Badge className="bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500/30 text-xs">
            OK
          </Badge>
        );
    }
  };

  return (
    <AnimatedPage>
      <SEO
        title="Dashboard - Servicebok"
        description="Översikt över alla fordon, servicekostnader och kommande underhåll."
      />

      <div className="min-h-screen bg-background pb-24">
        {/* Header */}
        <div className="sticky top-0 z-40 bg-background/95 backdrop-blur-sm border-b border-border safe-area-top">
          <div className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <img
                src={servicebokLogo}
                alt="Servicebok"
                className="h-8 w-auto"
              />
              <h1 className="text-xl font-bold text-foreground">Dashboard</h1>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3">
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Car className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {summaryStats.totalVehicles}
                    </p>
                    <p className="text-xs text-muted-foreground">Fordon</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-500/10">
                    <Wrench className="h-5 w-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-foreground">
                      {summaryStats.totalServiceEntries}
                    </p>
                    <p className="text-xs text-muted-foreground">Serviceposter</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10">
                    <Calendar className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground truncate">
                      {summaryStats.latestService}
                    </p>
                    <p className="text-xs text-muted-foreground">Senaste service</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/10">
                    <Gauge className="h-5 w-5 text-purple-500" />
                  </div>
                  <div>
                    <p className="text-lg font-bold text-foreground">
                      {summaryStats.avgMileage.toLocaleString("sv-SE")}
                    </p>
                    <p className="text-xs text-muted-foreground">Snitt mil</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts Section */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Statistik</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="monthly" className="w-full">
                <TabsList className="grid w-full grid-cols-3 mb-4">
                  <TabsTrigger value="monthly" className="text-xs">
                    Per månad
                  </TabsTrigger>
                  <TabsTrigger value="type" className="text-xs">
                    Typ
                  </TabsTrigger>
                  <TabsTrigger value="mileage" className="text-xs">
                    Körsträcka
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="monthly" className="h-[250px]">
                  {monthlyData.some((d) => d.Service > 0 || d.Reparation > 0) ? (
                    <ChartContainer config={chartConfig} className="h-full w-full">
                      <BarChart data={monthlyData}>
                        <XAxis
                          dataKey="name"
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                          axisLine={{ stroke: "hsl(var(--border))" }}
                        />
                        <YAxis
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                          axisLine={{ stroke: "hsl(var(--border))" }}
                        />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Bar
                          dataKey="Service"
                          fill="hsl(217, 91%, 60%)"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Reparation"
                          fill="hsl(45, 93%, 47%)"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ChartContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                      <p>Ingen data att visa</p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="type" className="h-[250px]">
                  {typeDistribution.some((d) => d.value > 0) ? (
                    <ChartContainer config={chartConfig} className="h-full w-full">
                      <PieChart>
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Pie
                          data={typeDistribution}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label={({ name, percent }) =>
                            `${name} ${(percent * 100).toFixed(0)}%`
                          }
                          labelLine={false}
                        >
                          {typeDistribution.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Pie>
                        <ChartLegend content={<ChartLegendContent />} />
                      </PieChart>
                    </ChartContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                      <p>Ingen data att visa</p>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="mileage" className="h-[250px]">
                  {mileageData.length > 0 ? (
                    <ChartContainer
                      config={Object.fromEntries(
                        vehicles.map((v, i) => [
                          v.registration_number,
                          {
                            label: v.registration_number,
                            color: vehicleColors[i % vehicleColors.length],
                          },
                        ])
                      )}
                      className="h-full w-full"
                    >
                      <LineChart data={mileageData}>
                        <XAxis
                          dataKey="date"
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                          axisLine={{ stroke: "hsl(var(--border))" }}
                        />
                        <YAxis
                          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                          axisLine={{ stroke: "hsl(var(--border))" }}
                        />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        {vehicles.map((vehicle, index) => (
                          <Line
                            key={vehicle.id}
                            type="monotone"
                            dataKey={vehicle.registration_number}
                            stroke={vehicleColors[index % vehicleColors.length]}
                            strokeWidth={2}
                            dot={{ fill: vehicleColors[index % vehicleColors.length] }}
                          />
                        ))}
                      </LineChart>
                    </ChartContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                      <p>Ingen data att visa</p>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>

          {/* Upcoming Service Section */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">Kommande service</CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingService.length > 0 ? (
                <ScrollArea className="h-[300px] pr-4">
                  <div className="space-y-3">
                    {upcomingService.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary cursor-pointer transition-colors"
                        onClick={() => navigate(`/vehicle/${item.vehicleId}`)}
                      >
                        <div className="flex items-center gap-3">
                          {getStatusIcon(item.status)}
                          <div>
                            <p className="font-medium text-foreground text-sm">
                              {item.serviceName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.registration}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            {item.daysLeft !== undefined && (
                              <p className="text-xs text-muted-foreground">
                                {item.daysLeft > 0
                                  ? `${item.daysLeft} dagar`
                                  : `${Math.abs(item.daysLeft)} dagar sen`}
                              </p>
                            )}
                            {item.kmLeft !== undefined && (
                              <p className="text-xs text-muted-foreground">
                                {item.kmLeft > 0
                                  ? `${item.kmLeft.toLocaleString("sv-SE")} km`
                                  : `${Math.abs(item.kmLeft).toLocaleString("sv-SE")} km över`}
                              </p>
                            )}
                          </div>
                          {getStatusBadge(item.status)}
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="h-[200px] flex flex-col items-center justify-center text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mb-2 opacity-50" />
                  <p>Inga serviceintervall konfigurerade</p>
                  <p className="text-xs">
                    Lägg till intervall på dina fordon
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <BottomNavigation onAddVehicle={() => navigate("/garage")} />
      </div>
    </AnimatedPage>
  );
};

export default Dashboard;
