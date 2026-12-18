import { lazy, type ComponentType } from 'react';

const CHAVE = 'croquio:recarregou-por-versao';

/** lazy() que sobrevive a uma publicação nova: quem estava com o app aberto pede o arquivo da versão
 *  antiga, que não existe mais. Nesse caso recarrega a página uma vez para pegar a versão nova. */
export function carregarTela<T extends ComponentType<any>>(importar: () => Promise<{ default: T }>) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return lazy(async () => {
    try {
      const m = await importar();
      sessionStorage.removeItem(CHAVE);
      return m;
    } catch (erro) {
      if (!sessionStorage.getItem(CHAVE)) {
        sessionStorage.setItem(CHAVE, '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
      throw erro;
    }
  });
}
