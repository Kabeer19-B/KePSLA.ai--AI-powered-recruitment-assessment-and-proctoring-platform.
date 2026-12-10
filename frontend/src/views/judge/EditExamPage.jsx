import React, { useEffect, useState } from 'react';
import { Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import { useNavigate, useParams } from 'react-router-dom';
import axiosInstance from '../../axios';
import { toast } from 'react-toastify';
import { useDispatch } from 'react-redux';
import { apiSlice } from '../../slices/apiSlice';

export default function EditExamPage() {
  const { examId } = useParams(); const navigate = useNavigate(); const dispatch = useDispatch(); const [form, setForm] = useState({ examName: '', totalQuestions: '', duration: '', liveDate: '', deadDate: '', instructions: '' });
  useEffect(() => { axiosInstance.get('/api/users/exam', { withCredentials: true }).then(({ data }) => { const exam = data.find((item) => item.examId === examId); if (exam) setForm({ examName: exam.examName, totalQuestions: exam.totalQuestions, duration: exam.duration, liveDate: exam.liveDate?.slice(0, 16), deadDate: exam.deadDate?.slice(0, 16), instructions: exam.instructions || '' }); }); }, [examId]);
  const update = async (event) => { event.preventDefault(); try { await axiosInstance.put(`/api/users/exam/${examId}`, form, { withCredentials: true }); dispatch(apiSlice.util.invalidateTags(['Exams'])); toast.success('Assessment updated'); navigate('/exam'); } catch (error) { toast.error(error.response?.data?.message || 'Unable to update assessment'); } };
  return <PageContainer title="Edit Assessment"><Card><CardContent><Typography variant="h4" mb={2}>Edit Assessment</Typography><Stack component="form" spacing={2} onSubmit={update}>{['examName', 'totalQuestions', 'duration', 'liveDate', 'deadDate', 'instructions'].map((field) => <TextField key={field} label={field} type={field.includes('Date') ? 'datetime-local' : field === 'instructions' ? 'text' : field === 'totalQuestions' || field === 'duration' ? 'number' : 'text'} multiline={field === 'instructions'} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} InputLabelProps={field.includes('Date') ? { shrink: true } : undefined} />)}<Button variant="contained" type="submit">Save changes</Button></Stack></CardContent></Card></PageContainer>;
}
