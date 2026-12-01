'use client';

import React from 'react';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { ThemeCanvasBuilder } from '@/components/domain/ThemeCanvasBuilder';

export default function AdminThemeBuilderPage() {
  return (
    <AdminLayout>
      <div className="mx-auto w-full max-w-[1600px] space-y-4">
        <ThemeCanvasBuilder mode="page" />
      </div>
    </AdminLayout>
  );
}
