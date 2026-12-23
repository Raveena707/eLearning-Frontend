import AuthPanel from '../../components/AuthPanel';

export const metadata = {
  title: 'Sign in | Fieldwork',
  description: 'Sign in with email, Google, GitHub or Facebook.',
};

export default function LoginPage() {
  return <AuthPanel mode="login" />;
}
