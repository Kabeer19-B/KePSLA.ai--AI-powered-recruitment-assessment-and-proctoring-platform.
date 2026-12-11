import React from 'react';
import { Alert, Button, CircularProgress, Grid, Stack, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import BlankCard from '../../../components/shared/BlankCard';
import ExamCard from './ExamCard';

const Exams = ({ userExams = [], isLoading, isError, error, onRetry }) => {

  if (isLoading) {
    return <Stack alignItems="center" spacing={1} sx={{ py: 6 }}><CircularProgress size={30} /><Typography color="text.secondary">Loading assessments…</Typography></Stack>;
  }

  if (isError) {
    return <Alert severity="error" role="alert" action={<Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}>Unable to load assessments. {error?.data?.message || 'Please try again.'}</Alert>;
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
