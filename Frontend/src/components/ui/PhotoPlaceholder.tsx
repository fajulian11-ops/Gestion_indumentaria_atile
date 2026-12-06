export default function PhotoPlaceholder({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center rounded-xl bg-[#eee7e0] text-xs text-[#8a807a] ${className}`}>
      Foto
    </div>
  );
}
