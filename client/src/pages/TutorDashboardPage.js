import React from 'react';
import { Container, Typography, Box, Grid, Card, CardContent } from '@mui/material';

const TutorDashboardPage = () => {
  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Tutor Dashboard
        </Typography>
        
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  My Students
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  View your current students and sessions
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Earnings
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Track your earnings and payment history
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default TutorDashboardPage;

