import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent,
  DialogTitle, Grid, IconButton, MenuItem, Select, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { Edit, Key, PersonAdd, Delete, AssignmentTurnedIn } from '@mui/icons-material';
import PageContainer from 'src/components/container/PageContainer';
import axiosInstance from '../../axios';
import { toast } from 'react-toastify';
import { useDispatch } from 'react-redux';
import { apiSlice } from '../../slices/apiSlice';
import BulkCandidateImporter from './components/BulkCandidateImporter';
import CredentialCenter from './components/CredentialCenter';

const emptyForm = { name: '', email: '', password: '', examIds: [] };

export default function CandidateManagementPage() {
  const dispatch = useDispatch();
  const [candidates, setCandidates] = useState([]);
  const [exams, setExams] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [assignment, setAssignment] = useState({ candidate: null, examId: '' });
  const [operationCredentials, setOperationCredentials] = useState([]);
  const [credentialOperation, setCredentialOperation] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setLoading(true); setError('');
      const [candidateResponse, examResponse] = await Promise.all([
        axiosInstance.get('/api/users/candidates', { withCredentials: true }),
        axiosInstance.get('/api/users/exam', { withCredentials: true }),
      ]);
      setCandidates(candidateResponse.data);
      setExams(examResponse.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load candidate management data');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const visibleCandidates = useMemo(() => {
    const value = search.toLowerCase();
    return candidates.filter((candidate) => `${candidate.name} ${candidate.email}`.toLowerCase().includes(value));
  }, [candidates, search]);
  const passwordByEmail = useMemo(() => new Map(operationCredentials.map((row) => [row.email.toLowerCase(), row.password])), [operationCredentials]);
  const regenerateAllCredentials = async () => {
    if (!window.confirm('This will invalidate every active candidate password belonging to your account and show the new passwords once. Continue?')) return;
    try { const response = await axiosInstance.post('/api/users/candidates/credentials/regenerate-all', {}, { withCredentials: true }); setOperationCredentials(response.data.credentials); setCredentialOperation(`New passwords generated for ${response.data.resetCount} active candidates`); toast.success('Active candidate passwords regenerated'); } catch (err) { toast.error(err.response?.data?.message || 'Could not regenerate passwords'); }
  };

  const submitCandidate = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim()) { toast.error('Candidate name and email are required'); return; }
    if (!editing && form.password && form.password.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    try {
      if (editing) {
        await axiosInstance.put(`/api/users/candidates/${editing._id}`, form, { withCredentials: true });
        toast.success('Candidate updated');
      } else {
        const response = await axiosInstance.post('/api/users/candidates', form, { withCredentials: true });
        const current = { name: response.data.name, email: response.data.email, phone: response.data.phone || '', password: response.data.temporaryPassword };
        setOperationCredentials([current]); setCredentialOperation('Credentials from manual candidate creation');
        toast.success('Candidate created');
      }
      setForm(emptyForm);
      setEditing(null);
      await load();
    } catch (err) { toast.error(err.response?.data?.message || 'Candidate save failed'); }
  };

  const toggleActive = async (candidate) => {
    try {
      await axiosInstance.put(`/api/users/candidates/${candidate._id}`, { isActive: !candidate.isActive }, { withCredentials: true });
      toast.success(candidate.isActive ? 'Candidate deactivated' : 'Candidate activated');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Status update failed'); }
  };

  const removeCandidate = async (candidate) => {
    if (!window.confirm(`Delete ${candidate.name}?`)) return;
    try {
      await axiosInstance.delete(`/api/users/candidates/${candidate._id}`, { withCredentials: true });
      toast.success('Candidate deleted');
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Candidate deletion failed'); }
  };

  const regenerateCredentials = async (candidate) => {
    try {
      const response = await axiosInstance.post(`/api/users/candidates/${candidate._id}/credentials`, {}, { withCredentials: true });
      const current = { name: candidate.name, email: response.data.email, phone: candidate.phone || '', password: response.data.temporaryPassword };
      setOperationCredentials([current]); setCredentialOperation('New password from reset action');
    } catch (err) { toast.error(err.response?.data?.message || 'Credential generation failed'); }
  };

  const assignExam = async () => {
    const exam = exams.find((item) => item.examId === assignment.examId);
    if (!exam) return;
    const assignedCandidates = [...new Set([...(exam.assignedCandidates || []), assignment.candidate._id])];
    try {
      await axiosInstance.put(`/api/users/exam/${exam.examId}/assign`, { candidateIds: assignedCandidates }, { withCredentials: true });
      dispatch(apiSlice.util.invalidateTags(['Exams']));
      toast.success('Exam assigned');
      setAssignment({ candidate: null, examId: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Exam assignment failed'); }
  };

  return (
    <PageContainer title="Candidate Management" description="Manage recruitment candidates">
      <Stack spacing={3}>
        {error && <Alert severity="error">{error}</Alert>}
        <BulkCandidateImporter onImported={load} onCredentialsGenerated={(rows) => { setOperationCredentials(rows); setCredentialOperation('Credentials from this bulk import'); }} />
        <Card><CardContent>
          <Typography variant="h5" mb={2}>{editing ? 'Edit Candidate' : 'Create Candidate'}</Typography>
          <Box component="form" onSubmit={submitCandidate}>
            <Grid container spacing={2}>
              <Grid item xs={12} md={3}><TextField fullWidth required label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Grid>
              <Grid item xs={12} md={3}><TextField fullWidth required type="email" label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Grid>
              {!editing && <Grid item xs={12} md={3}><TextField fullWidth type="password" label="Password (optional; min 8 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} inputProps={{ minLength: 8 }} helperText="Leave blank to generate credentials" /></Grid>}
              {!editing && <Grid item xs={12} md={3}><Select fullWidth multiple displayEmpty value={form.examIds} onChange={(e) => setForm({ ...form, examIds: e.target.value })} renderValue={(selected) => selected.length ? `${selected.length} published exam${selected.length > 1 ? 's' : ''} selected` : 'Assign published exams (optional)'}>{exams.filter((exam) => exam.published).map((exam) => <MenuItem key={exam.examId} value={exam.examId}>{exam.examName}</MenuItem>)}</Select></Grid>}
              <Grid item xs={12} md={3}><Button fullWidth sx={{ height: '56px' }} type="submit" variant="contained" startIcon={<PersonAdd />}>{editing ? 'Save Changes' : 'Create Candidate'}</Button></Grid>
            </Grid>
          </Box>
        </CardContent></Card>
        <Card><CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2} mb={2}>
            <Typography variant="h5">Candidates</Typography><Button variant="outlined" color="warning" onClick={regenerateAllCredentials}>Regenerate All Candidate Passwords</Button>
            <TextField size="small" label="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          </Stack>
          {loading ? <Typography color="text.secondary">Loading candidates and exams…</Typography> : <Table size="small"><TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Status</TableCell><TableCell>Assigned exams</TableCell><TableCell>Currently known password</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
            <TableBody>{visibleCandidates.map((candidate) => <TableRow key={candidate._id}>
              <TableCell>{candidate.name}</TableCell><TableCell>{candidate.email}</TableCell><TableCell>{candidate.isActive ? 'Active' : 'Deactivated'}</TableCell><TableCell>{candidate.assignedExams?.length ? <Stack spacing={0.5}>{candidate.assignedExams.map((exam) => <Typography key={exam.examId} variant="body2" color="success.main" fontWeight={600}>{exam.examName}</Typography>)}</Stack> : <Typography variant="body2" color="text.secondary">None</Typography>}</TableCell><TableCell>{candidate.isActive ? (passwordByEmail.get(candidate.email.toLowerCase()) || 'Unknown — use Generate credentials') : '—'}</TableCell>
              <TableCell align="right"><IconButton title="Edit" onClick={() => { setEditing(candidate); setForm({ name: candidate.name, email: candidate.email, password: '' }); }}><Edit /></IconButton><IconButton title="Generate credentials" onClick={() => regenerateCredentials(candidate)}><Key /></IconButton><IconButton title="Assign exam" onClick={() => setAssignment({ candidate, examId: '' })}><AssignmentTurnedIn /></IconButton><Button size="small" onClick={() => toggleActive(candidate)}>{candidate.isActive ? 'Deactivate' : 'Activate'}</Button><IconButton title="Delete" color="error" onClick={() => removeCandidate(candidate)}><Delete /></IconButton></TableCell>
            </TableRow>)}</TableBody>
          </Table>}
        </CardContent></Card>
        <CredentialCenter candidates={candidates} credentials={operationCredentials} operationLabel={credentialOperation} />
      </Stack>
      <Dialog open={Boolean(assignment.candidate)} onClose={() => setAssignment({ candidate: null, examId: '' })}><DialogTitle>Assign exam to {assignment.candidate?.name}</DialogTitle><DialogContent sx={{ minWidth: 360 }}><Select fullWidth value={assignment.examId} displayEmpty onChange={(e) => setAssignment({ ...assignment, examId: e.target.value })}><MenuItem value="" disabled>Select a published exam</MenuItem>{exams.filter((exam) => exam.published).map((exam) => <MenuItem key={exam.examId} value={exam.examId}>{exam.examName}</MenuItem>)}</Select></DialogContent><DialogActions><Button onClick={() => setAssignment({ candidate: null, examId: '' })}>Cancel</Button><Button variant="contained" disabled={!assignment.examId} onClick={assignExam}>Assign</Button></DialogActions></Dialog>
    </PageContainer>
  );
}
