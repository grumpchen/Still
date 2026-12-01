/** formā wave mark, adapted from the supplied logo. */
export default function BrandMark(){
 return <svg className="brand-mark-art" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
  <defs>
   <clipPath id="forma-mark-clip"><rect x="44" y="38" width="168" height="180" rx="57"/></clipPath>
  </defs>
  <rect x="44" y="38" width="168" height="180" rx="57" fill="#08090a"/>
  <rect x="44" y="38" width="168" height="180" rx="57" fill="none" stroke="#f5f6f6" strokeWidth="2.6"/>
  <g clipPath="url(#forma-mark-clip)" fill="none" stroke="#f5f6f6" strokeWidth="2.2" strokeLinecap="round">
   <path d="M42 92c37 12 60 4 86-12 28-17 54-42 88-34"/>
   <path d="M42 103c38 11 61 3 88-13 29-18 55-42 87-34"/>
   <path d="M42 115c39 10 63 1 91-15 29-17 57-41 85-33"/>
   <path d="M42 128c39 9 65-2 94-18 29-16 58-40 82-32"/>
   <path d="M42 141c42 8 67-5 97-22 29-16 58-39 79-31"/>
   <path d="M49 177c18-4 30-12 42-24 12-13 20-19 44-19h25"/>
   <path d="M48 188c31-17 49-30 72-32 37-4 52 29 90 19"/>
   <path d="M48 198c32-18 51-31 75-33 38-3 53 30 89 19"/>
   <path d="M48 208c34-19 53-32 77-34 39-3 55 30 87 19"/>
  </g>
 </svg>;
}
