import { renderFestioSocialCard } from './opengraph-image';

export const alt = 'FESTIO — Festival Management Suite for Schools & Colleges';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function TwitterImage() {
  return renderFestioSocialCard();
}
