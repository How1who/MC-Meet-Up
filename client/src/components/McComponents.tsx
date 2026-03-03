import React from "react";
import { Loader2 } from "lucide-react";

interface McButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
}

export const McButton = React.forwardRef<HTMLButtonElement, McButtonProps>(
  ({ className = "", children, isLoading, disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={isLoading || disabled}
        className={`mc-button px-6 py-4 flex items-center justify-center gap-2 text-sm md:text-base ${className}`}
        {...props}
      >
        {isLoading && <Loader2 className="w-5 h-5 animate-spin" />}
        {children}
      </button>
    );
  }
);
McButton.displayName = "McButton";

interface McInputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const McInput = React.forwardRef<HTMLInputElement, McInputProps>(
  ({ className = "", ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`mc-panel-inset px-4 py-3 outline-none focus:ring-4 focus:ring-white/20 font-body text-xl placeholder:text-gray-400 ${className}`}
        {...props}
      />
    );
  }
);
McInput.displayName = "McInput";

export const McPanel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => {
  return <div className={`mc-panel p-6 ${className}`}>{children}</div>;
};

export const McSpinner = () => {
  return (
    <div className="w-12 h-12 bg-[#8b8b8b] border-4 border-black animate-spin shadow-[inset_4px_4px_0px_0px_rgba(255,255,255,0.5),inset_-4px_-4px_0px_0px_rgba(0,0,0,0.5)]"></div>
  );
};
