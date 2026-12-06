import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};
export const contentType = 'image/png';

/**
 * Generates the 180x180 PNG Apple Touch Icon matching FESTIO's official app icon.
 */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#F8FAFF',
        }}
      >
        <svg
          width="132"
          height="132"
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M6 10.5A4.5 4.5 0 0 1 10.5 6H14A2 2 0 0 1 16 8V37A5 5 0 0 1 6 37Z"
            fill="#1D4ED8"
          />
          <rect x="19" y="6" width="14" height="10" rx="3" fill="#2563EB" />
          <rect x="36" y="6" width="6" height="10" rx="3" fill="#14B8A6" />
          <rect x="19" y="19" width="14" height="10" rx="3" fill="#2563EB" />
          <rect x="36" y="19.5" width="6" height="9" rx="3" fill="#F59E0B" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
