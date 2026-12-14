import TextPage from '@/components/site/TextPage';

export default function NotFound() {
  return (
    <TextPage title="Te strani ni">
      <p>
        Naslov je napačen ali pa je stran stare različice strani, ki je ni več. Vse prodaje so na{' '}
        <a href="/">zemljevidu</a>; prodaje po krajih najdete pod <a href="/#regije">regijami</a>.
      </p>
    </TextPage>
  );
}
