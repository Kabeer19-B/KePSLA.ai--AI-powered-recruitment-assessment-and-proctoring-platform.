import React, { useState } from 'react';
import { Alert, Button, Card, CardContent, Checkbox, FormControlLabel, List, ListItem, Stack, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import axiosInstance from '../../axios';
import PreExamVerification from './PreExamVerification';

export default function ExamDetailsV2() {
  const { examId } = useParams(); const navigate = useNavigate();
  const start = async (verification) => { try { const response = await axiosInstance.post(`/api/users/exam/${examId}/attempts`, { verification }, { withCredentials: true }); navigate(`/exam/${examId}/${response.data.attemptId}`); } catch (error) { toast.error(error.response?.data?.message || 'Unable to start exam'); } };
  return <Card><CardContent sx={{ p: { xs: 2, sm: 4 } }}><Typography variant="h3" mb={1}>Assessment instructions</Typography><Typography color="text.secondary" mb={2}>Prepare your workspace before starting. Answers save automatically and the server controls the timer.</Typography><Alert severity="warning" sx={{ mb: 2 }}>Keep this assessment tab active. Tab changes, window focus changes and fullscreen exits may be recorded for Admin review.</Alert><List dense><ListItem>Only one attempt is permitted.</ListItem><ListItem>Submission permanently locks the assessment.</ListItem><ListItem>You may reconnect and resume while time remains.</ListItem><ListItem>Correct answers are never shown.</ListItem></List><PreExamVerification onVerified={start} /></CardContent></Card>;
}
