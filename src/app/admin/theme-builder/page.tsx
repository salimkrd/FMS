import '@/app/public/public.css';
import { ElementorThemeBuilder } from '@/components/domain/ElementorThemeBuilder';

export const dynamic = 'force-dynamic';

export default function AdminThemeBuilderPage() {
  return (
    <ElementorThemeBuilder
      mode="fest-admin"
      festivalId="default"
      backHref="/admin"
    />
  );
}
