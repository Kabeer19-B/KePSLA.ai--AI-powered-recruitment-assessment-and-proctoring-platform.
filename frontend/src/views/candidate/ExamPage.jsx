import React from 'react';
import { useSelector } from 'react-redux';
import { Alert, Grid, Paper, Stack, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import DashboardCard from '../../components/shared/DashboardCard';
import Exams from './Components/Exams';
import { useGetExamsQuery } from 'src/slices/examApiSlice';

const ExamPage = () => {
  const { userInfo } = useSelector((state) => state.auth);
  const { data: exams = [], isLoading, isError, error, refetch } = useGetExamsQuery(undefined, {
    skip: !userInfo,
    refetchOnMountOrArgChange: true,
    refetchOnReconnect: true,
  });
  const published = exams.filter((exam) => exam.published).length;
  return (
    <PageContainer title="KePSLA.AI Assessments" description="Secure recruitment assessments">
      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
          <div><Typography variant="h3">{userInfo?.role === 'admin' || userInfo?.role === 'recruiter' ? 'Assessment workspace' : 'Your assigned assessments'}</Typography><Typography color="text.secondary">Manage and monitor secure MCQ assessments.</Typography></div>
        </Stack>
        <Grid container spacing={2}>
          {[['Total assessments', exams.length], ['Published', published], ['Available now', userInfo?.role === 'candidate' ? exams.length : published]].map(([label, value]) => <Grid item xs={12} sm={4} key={label}><Paper sx={{ p: 2.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}><Typography variant="body2" color="text.secondary">{label}</Typography><Typography variant="h3" color="primary.main" sx={{ mt: 0.5 }}>{value}</Typography></Paper></Grid>)}
        </Grid>
        <DashboardCard title={userInfo?.role === 'admin' || userInfo?.role === 'recruiter' ? 'All assessments' : 'Assigned assessments'} subtitle="Select an assessment to continue">
        {isError && <Alert severity="error" sx={{ mb: 2 }}>{error?.data?.message || 'Unable to load assessments.'}</Alert>}
        <Exams userExams={exams} isLoading={isLoading} isError={isError} error={error} onRetry={refetch} />
        </DashboardCard>
      </Stack>
    </PageContainer>
  );
};

export default ExamPage;
