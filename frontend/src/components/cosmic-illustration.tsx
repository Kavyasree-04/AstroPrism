import { useId } from "react";
type CosmicIllustrationProps = {
  variant?: "hero" | "service" | "portrait";
};

export default function CosmicIllustration({ variant = "hero" }: CosmicIllustrationProps) {
  const illustrationId = useId().replace(/:/g, "");
  return (
    <div className={"cosmic-illustration cosmic-illustration--" + variant} aria-hidden="true">
      <div className="cosmic-illustration-halo" />
      <div className="cosmic-orbit orbit-one" />
      <div className="cosmic-orbit orbit-two" />
      <div className="cosmic-orbit orbit-three" />
      <svg className="cosmic-constellation" viewBox="0 0 500 500" fill="none">
        <path d="m108 147 69 31 63-72 92 44 47 83-78 52-84 75-88-42-56-81 35-90Z" stroke="currentColor" strokeOpacity=".48" />
        <path d="m177 178 36 112m27-184 23 159m69-115-31 159m78-76-109 32m-143-37 143 37-56 117" stroke="currentColor" strokeOpacity=".23" />
        <circle cx="108" cy="147" r="3" fill="currentColor" /><circle cx="177" cy="178" r="3" fill="currentColor" />
        <circle cx="240" cy="106" r="3" fill="currentColor" /><circle cx="332" cy="150" r="3" fill="currentColor" />
        <circle cx="379" cy="233" r="3" fill="currentColor" /><circle cx="301" cy="285" r="3" fill="currentColor" />
        <circle cx="217" cy="360" r="3" fill="currentColor" /><circle cx="129" cy="318" r="3" fill="currentColor" />
        <circle cx="73" cy="237" r="3" fill="currentColor" />
      </svg>
      {variant === "portrait" ? (
        <svg className="portrait-silhouette" viewBox="0 0 320 360" fill="none">
          <defs>
            <linearGradient id={"portrait-skin-" + illustrationId} x1="106" y1="108" x2="225" y2="238" gradientUnits="userSpaceOnUse">
              <stop stopColor="#e8d8c7" />
              <stop offset=".58" stopColor="#bca9c8" />
              <stop offset="1" stopColor="#8d7a9d" />
            </linearGradient>
            <linearGradient id={"portrait-cloak-" + illustrationId} x1="80" y1="242" x2="252" y2="350" gradientUnits="userSpaceOnUse">
              <stop stopColor="#b7a5c3" />
              <stop offset=".55" stopColor="#756783" />
              <stop offset="1" stopColor="#39354e" />
            </linearGradient>
            <linearGradient id={"portrait-hair-" + illustrationId} x1="111" y1="46" x2="219" y2="214" gradientUnits="userSpaceOnUse">
              <stop stopColor="#ead9b3" />
              <stop offset=".52" stopColor="#bfa77d" />
              <stop offset="1" stopColor="#786484" />
            </linearGradient>
            <radialGradient id={"portrait-aura-" + illustrationId} cx="0" cy="0" r="1" gradientTransform="matrix(0 143 -143 0 160 174)" gradientUnits="userSpaceOnUse">
              <stop stopColor="#dcc49c" stopOpacity=".19" />
              <stop offset="1" stopColor="#9179a9" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="160" cy="174" r="143" fill={"url(#portrait-aura-" + illustrationId + ")"} />
          <circle cx="160" cy="174" r="119" stroke="#dcc49c" strokeOpacity=".35" />
          <circle cx="160" cy="174" r="103" stroke="#c7b3d8" strokeOpacity=".24" strokeDasharray="2 8" />
          <path d="M72 342c5-58 31-94 73-109l15-5 15 5c42 15 68 51 73 109H72Z" fill={"url(#portrait-cloak-" + illustrationId + ")"} />
          <path d="m126 230 34 37 34-37 18 9-30 44h-44l-30-44 18-9Z" fill="#e8d8c7" fillOpacity=".72" />
          <path d="M141 198h38v43c-10 11-28 11-38 0v-43Z" fill={"url(#portrait-skin-" + illustrationId + ")"} />
          <path d="M102 119c0-48 24-79 59-79 39 0 60 32 58 79l-5 69c-2 29-24 51-53 51-28 0-50-22-53-51l-6-69Z" fill={"url(#portrait-skin-" + illustrationId + ")"} />
          <path d="M99 144c-9-65 12-104 55-108 46-4 75 31 67 102-13-11-21-25-24-44-16 13-37 21-63 22-9 21-21 35-35 43Z" fill={"url(#portrait-hair-" + illustrationId + ")"} />
          <path d="M102 135c-5 42 3 76 23 99-24-8-39-30-43-64-3-31 4-55 20-73v38Zm115-12c13 14 19 33 16 59-3 24-13 41-28 51 14-30 17-65 12-104Z" fill="#83718b" fillOpacity=".8" />
          <path d="M133 156c6-4 12-4 18 0m22 0c6-4 12-4 18 0" stroke="#52465f" strokeOpacity=".66" strokeWidth="2" strokeLinecap="round" />
          <path d="M160 159v19m-12 14c7 5 17 5 24 0" stroke="#69566e" strokeOpacity=".63" strokeWidth="2" strokeLinecap="round" />
          <path d="M117 111c18-5 34-16 49-32 11 16 26 28 45 35" stroke="#f1dfb8" strokeOpacity=".72" strokeWidth="1.5" />
          <path d="m130 274 30 18 30-18" stroke="#e1ca9e" strokeOpacity=".8" strokeWidth="1.5" />
          <circle cx="160" cy="299" r="4" fill="#ead9b3" />
          <path d="m83 92 4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Zm155 112 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" fill="#ead9b3" fillOpacity=".85" />
          <circle cx="218" cy="83" r="2.5" fill="#ead9b3" /><circle cx="96" cy="228" r="2" fill="#cdb8d9" />
        </svg>
      ) : (
        <div className="cosmic-core"><span>✦</span></div>
      )}
      <span className="cosmic-glyph glyph-one">♈</span>
      <span className="cosmic-glyph glyph-two">☽</span>
      <span className="cosmic-glyph glyph-three">✳</span>
      <span className="cosmic-caption">{variant === "portrait" ? "A REFLECTIVE PRACTICE" : "A MAP, NOT A MANDATE"}</span>
    </div>
  );
}
