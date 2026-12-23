import AuthPanel from '../../components/AuthPanel';

export const metadata = {
  title: 'Join Fieldwork | Fieldwork',
  description: 'Create an account with email, Google, GitHub or Facebook.',
};

export default function RegisterPage() {
  return <AuthPanel mode="register" />;
}
