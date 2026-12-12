'use client';

import dynamic from 'next/dynamic';
import type { SceneCanvasProps } from '@/lib/contracts/components';

export const SceneCanvasDynamic = dynamic<SceneCanvasProps>(
  () => import('./SceneCanvas').then((mod) => mod.SceneCanvas),
  {
    ssr: false,
    loading: () => null,
  }
);
