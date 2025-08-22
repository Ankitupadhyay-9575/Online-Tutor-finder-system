import React from 'react';
import { Container, Typography, Box, Grid, Card, CardContent } from '@mui/material';

const StudentDashboardPage = () => {
  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Student Dashboard
        </Typography>
        
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  My Bookings
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  View your current and past tutoring sessions
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Find Tutors
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Search for qualified tutors in your area
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
};

export default StudentDashboardPage;

