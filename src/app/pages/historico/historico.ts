import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { BibliotecaService, EmprestimoListaApi } from '../../services/biblioteca';

type TipoEvento = 'Retirada' | 'Devolução';

interface EventoHistorico {
  chave: string;
  dia: string; // aaaa-mm-dd, usado só pra ordenar
  ordem: number;
  tipo: TipoEvento;
  ra: string;
  usuario: string;
  livro: string;
}

@Component({
  selector: 'app-historico',
  standalone: true,
  templateUrl: './historico.html',
  styleUrl: './historico.scss',
})
export class HistoricoComponent implements OnInit {
  biblioteca = inject(BibliotecaService);

  emprestimos = signal<EmprestimoListaApi[]>([]);
  carregando = signal(true);
  erro = signal('');

  eventos = computed<EventoHistorico[]>(() => {
    const lista: EventoHistorico[] = [];

    for (const emp of this.emprestimos()) {
      const base = {
        ordem: emp.id,
        ra: emp.ra ?? '—',
        usuario: emp.nome_aluno || emp.nome_solicitante || '—',
        livro: emp.titulo,
      };

      const diaRetirada = this.diaLocal(emp.data_emprestimo);
      if (diaRetirada) {
        lista.push({ ...base, chave: `${emp.id}-r`, dia: diaRetirada, tipo: 'Retirada' });
      }

      const diaDevolucao = this.diaLocal(emp.data_devolucao_real);
      if (emp.status === 'devolvido' && diaDevolucao) {
        lista.push({ ...base, chave: `${emp.id}-d`, dia: diaDevolucao, tipo: 'Devolução' });
      }
    }

    // Mais recentes primeiro; no mesmo dia, a devolução vem antes da retirada
    return lista.sort((a, b) => {
      if (a.dia !== b.dia) return b.dia.localeCompare(a.dia);
      if (a.tipo !== b.tipo) return a.tipo === 'Devolução' ? -1 : 1;
      return b.ordem - a.ordem;
    });
  });

  ngOnInit(): void {
    this.biblioteca.listarEmprestimosApi().subscribe({
      next: (lista) => {
        this.emprestimos.set(lista);
        this.carregando.set(false);
      },
      error: () => {
        this.erro.set('Erro ao carregar o histórico.');
        this.carregando.set(false);
      },
    });
  }

  // --- Datas ---

  // Aceita "2026-09-21" ou "2026-09-21T03:00:00.000Z" e devolve "aaaa-mm-dd" no fuso local
  private diaLocal(valor: string | null): string | null {
    if (!valor) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;

    const d = new Date(valor);
    if (isNaN(d.getTime())) return null;

    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  formatarData(dia: string): string {
    const [ano, mes, diaMes] = dia.split('-');
    return `${diaMes}/${mes}/${ano}`;
  }
}