import { Redirect, useLocalSearchParams } from 'expo-router';

import { PostForm } from '@/components/post-form';
import { PostMissing } from '@/components/post-missing';
import { isActive } from '@/lib/pet-text';
import { usePost } from '@/lib/posts';
import { useSession } from '@/lib/session';

/** PUB-06: corregir o eliminar un reporte propio. */
export default function EditarPublicacionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession().user?.uid;
  const { data: post, failed } = usePost(id);
  if (!post) return <PostMissing loaded={post === null} failed={failed} />;
  if (post.ownerId !== uid || !isActive(post)) {
    return <Redirect href={{ pathname: '/publicacion/[id]', params: { id } }} />;
  }
  return <PostForm post={post} />;
}
