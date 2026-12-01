const express = require('express');
const router = express.Router();
const pool = require('../db');

// GET /api/livros — lista todos os livros
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM livros ORDER BY titulo');
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao buscar livros' });
  }
});

// GET /api/livros/:id — busca um livro específico
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM livros WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ erro: 'Livro não encontrado' });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao buscar livro' });
  }
});

// POST /api/livros — cadastra um novo livro
router.post('/', async (req, res) => {
  const { titulo, autor, isbn, categoria, editora, ano_publicacao, descricao, paginas, capa_url } = req.body;

  if (!titulo || !autor) {
    return res.status(400).json({ erro: 'Título e autor são obrigatórios' });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO livros (titulo, autor, isbn, categoria, editora, ano_publicacao, descricao, paginas, capa_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        titulo,
        autor,
        isbn || null,
        categoria || null,
        editora || null,
        ano_publicacao || null,
        descricao || null,
        paginas || null,
        capa_url || null,
      ]
    );
    res.status(201).json({
      id: result.insertId, titulo, autor, isbn, categoria, editora, ano_publicacao, descricao, paginas, capa_url
    });
  } catch (err) {
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ erro: 'Este ISBN já está cadastrado.' });
    }
    // Mostra o motivo real enquanto estamos desenvolvendo (tira isso antes de publicar o sistema)
    res.status(500).json({ erro: `Erro ao cadastrar livro: ${err.sqlMessage || err.message}` });
  }
});
// PUT /api/livros/:id — atualiza um livro
router.put('/:id', async (req, res) => {
  const { titulo, autor, isbn, categoria, editora, ano_publicacao } = req.body;

  try {
    const [result] = await pool.query(
      `UPDATE livros SET titulo = ?, autor = ?, isbn = ?, categoria = ?, editora = ?, ano_publicacao = ?
       WHERE id = ?`,
      [titulo, autor, isbn || null, categoria || null, editora || null, ano_publicacao || null, req.params.id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ erro: 'Livro não encontrado' });
    res.json({ mensagem: 'Livro atualizado com sucesso' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao atualizar livro' });
  }
});

// DELETE /api/livros/:id — remove um livro (e seus exemplares)
router.delete('/:id', async (req, res) => {
  try {
    const livroId = req.params.id;

    // 1. Verificar se há empréstimos ativos para este livro
    const [ativos] = await pool.query(
      `SELECT emp.id FROM emprestimos emp
       JOIN exemplares ex ON ex.id = emp.exemplar_id
       WHERE ex.livro_id = ? AND emp.status != 'devolvido'`,
      [livroId]
    );

    if (ativos.length > 0) {
      return res.status(400).json({
        erro: 'Não é possível remover o livro pois há exemplar(es) emprestado(s) no momento. Conclua a devolução antes de excluir.'
      });
    }

    // 2. Remove o histórico de empréstimos já devolvidos vinculados aos exemplares deste livro
    await pool.query(
      `DELETE emp FROM emprestimos emp
       JOIN exemplares ex ON ex.id = emp.exemplar_id
       WHERE ex.livro_id = ?`,
      [livroId]
    );

    // 3. Deleta o livro (os exemplares são excluídos pelo CASCADE da chave estrangeira)
    const [result] = await pool.query('DELETE FROM livros WHERE id = ?', [livroId]);
    if (result.affectedRows === 0) return res.status(404).json({ erro: 'Livro não encontrado' });

    res.json({ mensagem: 'Livro removido com sucesso' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ erro: 'Erro ao remover livro: ' + (err.sqlMessage || err.message) });
  }
});

module.exports = router;