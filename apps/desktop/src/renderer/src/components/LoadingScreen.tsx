import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

interface LoadingScreenProps {
  message: string;
}

export function LoadingScreen({ message }: LoadingScreenProps) {
  const [dots, setDots] = useState("");

  useEffect(() => {
    let count = 0;
    const interval = setInterval(() => {
      count = (count + 1) % 4;
      setDots(".".repeat(count));
    }, 400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-canvas p-8">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto h-12 w-12 animate-spin border-3 border-primary border-t-transparent rounded-full mb-4" />
        <p className="text-mute text-sm">{message}{dots}</p>
      </div>
    </div>
  );
}