import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');

export const options = {

    stages: [
        { duration: '30s', target: 5 },
        { duration: '1m', target: 10 },
        { duration: '1m', target: 25 },
        { duration: '1m', target: 50 },
        { duration: '30s', target: 0 },
    ],

    thresholds: {
        http_req_failed: ['rate<0.01'],
        http_req_duration: ['p(95)<2000'],
        errors: ['rate<0.01'],
    },
};

export default function () {

    const url =
        'http://localhost:3000/api/v1/eligibility/members/KISE-000023-A';

    const params = {
        headers: {
            Authorization: `Bearer ${__ENV.CBHI_TOKEN}`,
            Accept: 'application/json',
        },
    };

    const response = http.get(url, params);

    const success = check(response, {
        'status is 200': (r) => r.status === 200,
        'response time < 2 seconds': (r) =>
            r.timings.duration < 2000,
    });

    errorRate.add(!success);

    sleep(1);
}