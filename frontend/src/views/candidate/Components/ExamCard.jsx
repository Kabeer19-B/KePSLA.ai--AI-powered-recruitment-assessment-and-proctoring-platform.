import * as React from 'react';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardMedia from '@mui/material/CardMedia';
import Typography from '@mui/material/Typography';
import { CardActionArea, Chip, IconButton, Stack, Box, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import DeleteIcon from '../../judge/components/DeleteIcon';
import { useSelector } from 'react-redux';
import { useDispatch } from 'react-redux';
import { apiSlice } from '../../../slices/apiSlice';
import { toast } from 'react-toastify';
import axiosInstance from '../../../axios';

const imgUrl =
  'https://images.unsplash.com/photo-1555949963-aa79dcee981c?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MjB8fGNvbXB1dGVyJTIwc2NpZW5jZXxlbnwwfHwwfHx8MA%3D%3D&w=1000&q=80';

export default function ExamCard({ exam }) {
  const { examName, duration, totalQuestions, examId, liveDate, deadDate } = exam;
  const { userInfo } = useSelector((state) => state.auth);
  const isAdmin = userInfo?.role === 'admin';
  const dispatch = useDispatch();

  const navigate = useNavigate();
  const isExamActive = true;
  const publishExam = async (event) => {
    event.stopPropagation();
    try { await axiosInstance.post(`/api/users/exam/${examId}/publish`, {}, { withCredentials: true }); dispatch(apiSlice.util.invalidateTags(['Exams'])); toast.success('Exam published'); } catch (error) { toast.error(error.response?.data?.message || 'Unable to publish exam'); }
  };

  const handleCardClick = () => {
    if (isAdmin) {
      toast.error('Admins cannot take candidate exams');
    }
    if (isExamActive && !isAdmin) {
      navigate(`/exam/${examId}`);
    }
  };

  return (
    <Card>
      <CardActionArea onClick={handleCardClick}>
        <CardMedia component="img" height="140" image={imgUrl} alt="Exam" />
        <CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
            <Typography gutterBottom variant="h5" component="div">
              {examName}
            </Typography>
            {!isAdmin && <Chip size="small" label={exam.published ? 'Assigned' : 'Draft'} color={exam.published ? 'success' : 'default'} />}
            {/* Delete icon at the right end - only show for admins */}
            {isAdmin && (
              <Stack direction="row"><Button size="small" onClick={(event) => { event.stopPropagation(); navigate(`/edit-exam/${examId}`); }}>Edit</Button><Button size="small" onClick={publishExam} disabled={exam.published}>Publish</Button><IconButton aria-label="delete"><DeleteIcon examId={examId} /></IconButton></Stack>
            )}
          </Stack>

          <Typography variant="body2" color="text.secondary">
            MCQ
          </Typography>

          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" mt={1} spacing={1}>
            <Typography variant="h6">{totalQuestions} ques</Typography>
            <Typography color="textSecondary">{duration}</Typography>
          </Stack>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}
