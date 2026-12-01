import { useLocalSearchParams } from 'expo-router';
import { Placeholder } from '../../ui/Placeholder';

export default function CardPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Placeholder title={id} />;
}
