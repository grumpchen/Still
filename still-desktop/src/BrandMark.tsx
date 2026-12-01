/** formā wave mark, adapted from the supplied logo. */
export default function BrandMark(){
 return <svg className="brand-mark-art" viewBox="0 0 256 256" aria-hidden="true" focusable="false">
  <defs>
  <clipPath id="forma-mark-clip"><rect x="32" y="32" width="192" height="192" rx="66"/></clipPath>
  </defs>
  <rect x="32" y="32" width="192" height="192" rx="66" fill="#08090a"/>
  <rect x="32" y="32" width="192" height="192" rx="66" fill="none" stroke="#f5f6f6" strokeWidth="2.6"/>
  <g clipPath="url(#forma-mark-clip)" fill="none" stroke="#f5f6f6" strokeWidth="2.2" strokeLinecap="round">
   <path d="M30 91c39 12 65 4 94-13 29-17 61-43 101-34"/>
   <path d="M30 103c40 11 67 3 97-14 30-17 62-42 98-33"/>
   <path d="M30 115c42 10 69 1 100-15 31-17 64-41 95-32"/>
   <path d="M30 128c43 9 72-2 103-18 32-16 65-40 92-31"/>
   <path d="M30 141c45 8 75-5 107-22 32-16 66-39 89-30"/>
   <path d="M39 180c22-7 34-17 48-31 14-14 22-21 53-21h35"/>
   <path d="M38 190c35-19 55-32 82-34 41-3 59 31 104 20"/>
   <path d="M38 201c36-20 58-33 85-35 42-3 60 31 102 20"/>
   <path d="M38 212c38-21 60-34 88-36 44-3 62 31 99 20"/>
  </g>
 </svg>;
}
