/**
 * Marca oficial do Instituto Viva Melhor.
 * @param {{ size?: 'sm' | 'md' | 'lg', showText?: boolean, inverted?: boolean }} props
 */
export default function BrandLogo({ size = 'md', showText = true, inverted = false }) {
  const heights = { sm: 'h-10', md: 'h-14', lg: 'h-20' };

  return (
    <div className="flex items-center gap-3">
      <img
        src="/logo-ivm.png"
        alt="Instituto Viva Melhor"
        className={`${heights[size]} w-auto object-contain`}
      />
      {showText ? (
        <div className="leading-tight">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ivm-orange">
            Instituto
          </p>
          <p className={`text-sm font-extrabold ${inverted ? 'text-white' : 'text-ivm-blue'}`}>
            Viva Melhor
          </p>
        </div>
      ) : null}
    </div>
  );
}
