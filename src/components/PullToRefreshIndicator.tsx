import { RefreshCw } from "lucide-react";

interface PullToRefreshIndicatorProps {
  pullDistance: number;
  isRefreshing: boolean;
  isTriggered: boolean;
}

export const PullToRefreshIndicator = ({ 
  pullDistance, 
  isRefreshing, 
  isTriggered 
}: PullToRefreshIndicatorProps) => {
  const opacity = Math.min(pullDistance / 50, 1);
  const scale = Math.min(pullDistance / 80, 1);
  
  if (pullDistance === 0 && !isRefreshing) return null;

  return (
    <div 
      className="fixed top-0 left-0 right-0 flex justify-center items-center h-16 bg-card/80 backdrop-blur-sm z-50"
      style={{
        opacity,
        transform: `translateY(${Math.max(pullDistance - 100, -100)}px)`
      }}
    >
      <div className="flex items-center gap-2 text-primary">
        <RefreshCw 
          className={`h-5 w-5 ${isRefreshing ? 'animate-spin' : ''}`}
          style={{
            transform: `scale(${scale}) rotate(${isTriggered && !isRefreshing ? pullDistance * 2 : 0}deg)`
          }}
        />
        <span className="text-sm font-medium">
          {isRefreshing ? 'Uppdaterar...' : isTriggered ? 'Släpp för att uppdatera' : 'Dra ner för att uppdatera'}
        </span>
      </div>
    </div>
  );
};