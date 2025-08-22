import { useState, useRef, useEffect } from 'react';
import { Card } from "@/components/ui/card";
import { Trash2, Edit3 } from "lucide-react";
import { useHaptics } from "@/hooks/useHaptics";

interface SwipeableCardProps {
  children: React.ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onTap?: () => void;
  leftAction?: {
    icon: React.ReactNode;
    color: string;
    label: string;
  };
  rightAction?: {
    icon: React.ReactNode;
    color: string;
    label: string;
  };
  className?: string;
}

export const SwipeableCard = ({
  children,
  onSwipeLeft,
  onSwipeRight,
  onTap,
  leftAction = {
    icon: <Edit3 className="h-5 w-5" />,
    color: "bg-primary",
    label: "Redigera"
  },
  rightAction = {
    icon: <Trash2 className="h-5 w-5" />,
    color: "bg-destructive",
    label: "Ta bort"
  },
  className = ""
}: SwipeableCardProps) => {
  const [translateX, setTranslateX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const { impactLight, impactMedium } = useHaptics();

  const SWIPE_THRESHOLD = 100;
  const MAX_TRANSLATE = 120;

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true);
    const touch = e.touches[0];
    cardRef.current?.setAttribute('data-start-x', touch.clientX.toString());
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || !cardRef.current) return;

    const touch = e.touches[0];
    const startX = parseFloat(cardRef.current.getAttribute('data-start-x') || '0');
    const currentX = touch.clientX;
    const deltaX = currentX - startX;

    // Limit translation
    const limitedDelta = Math.max(-MAX_TRANSLATE, Math.min(MAX_TRANSLATE, deltaX));
    setTranslateX(limitedDelta);

    // Haptic feedback at threshold
    if (Math.abs(limitedDelta) > SWIPE_THRESHOLD && Math.abs(translateX) <= SWIPE_THRESHOLD) {
      impactLight();
    }
  };

  const handleTouchEnd = async () => {
    if (!isDragging) return;
    setIsDragging(false);

    if (Math.abs(translateX) > SWIPE_THRESHOLD) {
      setIsAnimating(true);
      await impactMedium();

      if (translateX > 0 && onSwipeRight) {
        // Animate out right
        setTranslateX(300);
        setTimeout(() => {
          onSwipeRight();
          resetCard();
        }, 200);
      } else if (translateX < 0 && onSwipeLeft) {
        // Animate out left
        setTranslateX(-300);
        setTimeout(() => {
          onSwipeLeft();
          resetCard();
        }, 200);
      } else {
        resetCard();
      }
    } else {
      resetCard();
    }
  };

  const resetCard = () => {
    setTranslateX(0);
    setIsAnimating(false);
  };

  const handleClick = async () => {
    if (Math.abs(translateX) < 10 && onTap) {
      await impactLight();
      onTap();
    }
  };

  const getActionOpacity = (side: 'left' | 'right') => {
    const absTranslate = Math.abs(translateX);
    if (side === 'left' && translateX > 0) {
      return Math.min(absTranslate / SWIPE_THRESHOLD, 1);
    }
    if (side === 'right' && translateX < 0) {
      return Math.min(absTranslate / SWIPE_THRESHOLD, 1);
    }
    return 0;
  };

  return (
    <div className="relative overflow-hidden rounded-lg">
      {/* Left Action */}
      {onSwipeRight && (
        <div 
          className={`absolute inset-y-0 left-0 w-24 flex items-center justify-center ${leftAction.color} text-white z-10`}
          style={{ opacity: getActionOpacity('left') }}
        >
          <div className="flex flex-col items-center gap-1">
            {leftAction.icon}
            <span className="text-xs font-medium">{leftAction.label}</span>
          </div>
        </div>
      )}

      {/* Right Action */}
      {onSwipeLeft && (
        <div 
          className={`absolute inset-y-0 right-0 w-24 flex items-center justify-center ${rightAction.color} text-white z-10`}
          style={{ opacity: getActionOpacity('right') }}
        >
          <div className="flex flex-col items-center gap-1">
            {rightAction.icon}
            <span className="text-xs font-medium">{rightAction.label}</span>
          </div>
        </div>
      )}

      {/* Card */}
      <Card
        ref={cardRef}
        className={`
          relative z-20 cursor-pointer transition-transform
          ${isDragging ? 'duration-0' : 'duration-300 ease-out'}
          ${className}
        `}
        style={{
          transform: `translateX(${translateX}px)`,
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleClick}
      >
        {children}
      </Card>
    </div>
  );
};