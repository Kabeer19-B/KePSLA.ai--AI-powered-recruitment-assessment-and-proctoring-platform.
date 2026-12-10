import React from 'react';
import { Alert, CircularProgress, Grid, Stack, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import BlankCard from '../../../components/shared/BlankCard';
import ExamCard from './ExamCard';
import { useGetExamsQuery } from 'src/slices/examApiSlice';

const Exams = () => {
  // Fetch exam data from the backend using useGetExamsQuery
  const { data: userExams = [], isLoading, isError, error } = useGetExamsQuery();

  if (isLoading) {
    return <Stack alignItems="center" spacing={1} sx={{ py: 6 }}><CircularProgress size={30} /><Typography color="text.secondary">Loading assessments…</Typography></Stack>;
  }

  if (isError) {
    return <Alert severity="error" role="alert">Unable to load assessments. {error?.data?.message || 'Please refresh and try again.'}</Alert>;
  }

  return (
    <PageContainer title="Exams" description="List of exams">
      <Grid container spacing={3}>
        {userExams.map((exam) => (
          <Grid item sm={6} md={4} lg={3} key={exam._id}>
            <BlankCard>
              <ExamCard exam={exam} />
            </BlankCard>
          </Grid>
        ))}
        {!userExams.length && <Grid item xs={12}><Alert severity="info">No assessments are currently available for this account.</Alert></Grid>}
      </Grid>
    </PageContainer>
  );
};

export default Exams;
