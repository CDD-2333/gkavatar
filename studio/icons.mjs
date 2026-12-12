// Small line icons use a common viewBox and inherit the control color.
const paths = {
  calendar:'M7 2v5m10-5v5M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2Z M7 14h.2m4.8 0h.2m4.8 0h.2M7 17.5h.2m4.8 0h.2',
  help:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17h.01',
  down:'m6 9 6 6 6-6', minus:'M5 12h14', plus:'M5 12h14M12 5v14',
  rotate:'M21 3v6h-6m5.4-.4A9 9 0 1 0 21 15',
  reset:'M3 5v5h5M3.6 9a9 9 0 1 1-.3 6',
  x:'m6 6 12 12M18 6 6 18',
  check:'m4 12 5 5 11-11',
  circle:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 2v20m0-15 3-3m-3 8 6-6m-6 11 8.5-8.5M13 21l8-8',
  shield:'m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5zM8.5 11.5 11 14l4.5-5',
  upload:'M7 18H6a5 5 0 0 1-.7-9.97A7 7 0 0 1 19 9.5a4.3 4.3 0 0 1-.8 8.5H17M8.5 13.5 12 10l3.5 3.5M12 10v11',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  heart:'M12 21 3 12C-2 4 7-1 12 6 17-1 26 4 21 12Z',
  github:'M12 .7C5.6.7.5 5.9.5 12.3c0 5.1 3.3 9.4 7.9 11 .58.1.79-.26.79-.56v-2.15c-3.21.7-3.9-1.4-3.9-1.4-.52-1.34-1.28-1.69-1.28-1.69-1.04-.72.08-.7.08-.7 1.16.08 1.77 1.2 1.77 1.2 1.03 1.8 2.7 1.27 3.37.98.1-.75.41-1.26.74-1.55-2.56-.3-5.25-1.3-5.25-5.72 0-1.27.45-2.3 1.19-3.1-.12-.3-.51-1.48.11-3.08 0 0 .97-.31 3.18 1.18a11.2 11.2 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.6.24 2.78.12 3.08.74.8 1.18 1.83 1.18 3.1 0 4.44-2.7 5.42-5.27 5.71.42.36.79 1.07.79 2.16v3.16c0 .31.2.67.79.56 4.6-1.56 7.9-5.9 7.9-11C23.5 5.9 18.4.7 12 .7Z'
};
export function icon(key){
  const solid = ['github','heart'].includes(key);
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="${solid?'currentColor':'none'}" stroke="${solid?'none':'currentColor'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
}
