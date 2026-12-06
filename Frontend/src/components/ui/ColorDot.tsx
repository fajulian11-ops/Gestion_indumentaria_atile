export default function ColorDot({ hex }: { hex: string }) {
  return (
    <span
      aria-hidden="true"
      className="mr-2 inline-block size-3.5 rounded-full border border-[#cfc6bd] align-[-2px]"
      style={{ backgroundColor: hex }}
    />
  );
}
