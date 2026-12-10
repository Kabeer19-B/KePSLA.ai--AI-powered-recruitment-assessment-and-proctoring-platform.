import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControl, FormControlLabel, FormLabel, IconButton, MenuItem, Radio, Select, Stack, TextField, Typography } from '@mui/material';
import { ArrowDownward, ArrowUpward, Delete, Edit, Visibility } from '@mui/icons-material';
import { useCreateQuestionMutation, useDeleteQuestionMutation, useGetExamsQuery, useGetQuestionsQuery, useUpdateQuestionMutation } from 'src/slices/examApiSlice';
import { toast } from 'react-toastify';
import QuestionPaperImporter from './QuestionPaperImporter';

const emptyForm = () => ({ question: '', options: ['', '', '', ''], correct: 0, ansmarks: 1 });

export default function AddQuestionForm() {
  const { data: exams = [] } = useGetExamsQuery();
  const [examId, setExamId] = useState('');
  const { data: savedQuestions = [], isLoading: questionsLoading } = useGetQuestionsQuery(examId, { skip: !examId });
  const [createQuestion, { isLoading: creating }] = useCreateQuestionMutation();
  const [updateQuestion] = useUpdateQuestionMutation();
  const [deleteQuestion] = useDeleteQuestionMutation();
  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => { if (!examId && exams[0]) setExamId(exams[0].examId); }, [exams, examId]);
  useEffect(() => { setQuestions(savedQuestions); setEditingId(null); setForm(emptyForm()); }, [savedQuestions]);
  const selectedExam = useMemo(() => exams.find((exam) => exam.examId === examId), [exams, examId]);
  const changeOption = (index, value) => setForm((old) => ({ ...old, options: old.options.map((item, i) => i === index ? value : item) }));
  const resetForm = () => { setForm(emptyForm()); setEditingId(null); };
  const submit = async (event) => {
    event.preventDefault();
    if (!examId || !form.question.trim() || form.options.some((option) => !option.trim())) return toast.error('Enter a question and all four options.');
    const payload = { examId, question: form.question.trim(), options: form.options.map((optionText, index) => ({ optionText: optionText.trim(), isCorrect: index === Number(form.correct) })), ansmarks: Number(form.ansmarks) || 1 };
    try {
      const result = editingId ? await updateQuestion({ questionId: editingId, ...payload }).unwrap() : await createQuestion(payload).unwrap();
      setQuestions((old) => editingId ? old.map((item) => item._id === editingId ? result : item) : [...old, result]);
      toast.success(editingId ? 'Question updated' : 'Question saved'); resetForm();
    } catch (error) { toast.error(error?.data?.message || 'Could not save question'); }
  };
  const edit = (item) => { setEditingId(item._id); setForm({ question: item.question, options: item.options.map((option) => option.optionText), correct: Math.max(0, item.options.findIndex((option) => option.isCorrect)), ansmarks: item.ansmarks || 1 }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const remove = async (id) => { if (!window.confirm('Delete this question?')) return; try { await deleteQuestion(id).unwrap(); setQuestions((old) => old.filter((item) => item._id !== id)); toast.success('Question deleted'); } catch (error) { toast.error(error?.data?.message || 'Could not delete question'); } };
  const move = (index, direction) => setQuestions((old) => { const next = index + direction; if (next < 0 || next >= old.length) return old; const copy = [...old]; [copy[index], copy[next]] = [copy[next], copy[index]]; return copy; });
  return <Stack spacing={2}>
    <FormControl fullWidth><FormLabel>Select assessment</FormLabel><Select value={examId} onChange={(event) => setExamId(event.target.value)}>{exams.map((exam) => <MenuItem key={exam.examId} value={exam.examId}>{exam.examName}</MenuItem>)}</Select></FormControl>
    {!examId && <Alert severity="info">Create an assessment first, then add its MCQ questions here.</Alert>}
    {examId && <QuestionPaperImporter examId={examId} onImported={(imported) => setQuestions((old) => [...old, ...imported])} />}
    <Card variant="outlined"><CardContent component="form" onSubmit={submit}><Typography variant="h5" mb={2}>{editingId ? 'Edit question' : 'Add MCQ'}</Typography><TextField label="Question text" value={form.question} onChange={(event) => setForm({ ...form, question: event.target.value })} fullWidth multiline minRows={2} sx={{ mb: 2 }} />{form.options.map((option, index) => <Stack key={index} direction="row" spacing={1} alignItems="center" mb={1}><TextField label={`Option ${index + 1}`} value={option} onChange={(event) => changeOption(index, event.target.value)} fullWidth /><FormControlLabel control={<Radio checked={Number(form.correct) === index} onChange={() => setForm({ ...form, correct: index })} />} label="Correct" /></Stack>)}<TextField label="Marks" type="number" value={form.ansmarks} onChange={(event) => setForm({ ...form, ansmarks: event.target.value })} inputProps={{ min: 1, step: 1 }} sx={{ mt: 1 }} /><Stack direction="row" spacing={1} mt={2}><Button type="submit" variant="contained" disabled={creating}>{editingId ? 'Save changes' : 'Add question'}</Button>{editingId && <Button onClick={resetForm}>Cancel edit</Button>}<Button variant="outlined" startIcon={<Visibility />} onClick={() => setPreviewOpen(true)} disabled={!questions.length}>Preview exam</Button></Stack></CardContent></Card>
    <Card variant="outlined"><CardContent><Typography variant="h5">Saved questions {selectedExam ? `— ${selectedExam.examName}` : ''}</Typography>{questionsLoading && <Typography color="text.secondary">Loading questions…</Typography>}{!questionsLoading && !questions.length && <Typography color="text.secondary" mt={1}>No questions saved yet.</Typography>}{questions.map((item, index) => <Box key={item._id} sx={{ py: 1.5 }}><Stack direction="row" alignItems="center" spacing={1}><Typography fontWeight={600} sx={{ flex: 1 }}>{index + 1}. {item.question}</Typography><IconButton aria-label="move up" onClick={() => move(index, -1)} disabled={index === 0}><ArrowUpward /></IconButton><IconButton aria-label="move down" onClick={() => move(index, 1)} disabled={index === questions.length - 1}><ArrowDownward /></IconButton><IconButton aria-label="edit" onClick={() => edit(item)}><Edit /></IconButton><IconButton aria-label="delete" color="error" onClick={() => remove(item._id)}><Delete /></IconButton></Stack><Typography variant="body2" color="text.secondary">{item.options.map((option, optionIndex) => `${String.fromCharCode(65 + optionIndex)}. ${option.optionText}${option.isCorrect ? ' ✓' : ''}`).join('   ')} · {item.ansmarks || 0} marks</Typography>{index < questions.length - 1 && <Divider sx={{ mt: 1 }} />}</Box>)}</CardContent></Card>
    <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="md" fullWidth><DialogTitle>{selectedExam?.examName || 'Exam'} preview</DialogTitle><DialogContent>{questions.map((item, index) => <Box key={item._id || index} mb={2}><Typography fontWeight={600}>{index + 1}. {item.question}</Typography>{item.options.map((option, optionIndex) => <Typography key={optionIndex} variant="body2" sx={{ ml: 2 }}>{String.fromCharCode(65 + optionIndex)}. {option.optionText}</Typography>)}</Box>)}</DialogContent><DialogActions><Button onClick={() => setPreviewOpen(false)}>Close</Button></DialogActions></Dialog>
  </Stack>;
}
