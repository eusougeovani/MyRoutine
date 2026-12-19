// Avisos curtos na tela ("Tarefa concluída", com Desfazer). Qualquer módulo chama aviso(); o app mostra (toast.js).
export const aviso = (msg, desfazer) => document.dispatchEvent(new CustomEvent("aviso", { detail: { msg, desfazer } }));
