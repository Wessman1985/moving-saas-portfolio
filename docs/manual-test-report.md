# Manual Test Report – Moving SaaS

## Test overview

| Property        | Result                                       |
| --------------- | -------------------------------------------- |
| Test date       | 2026-11-29                                   |
| Application     | Moving SaaS MVP                              |
| Environment     | Local development                            |
| Browser         | Microsoft Edge                               |
| Test method     | Manual functional and access-control testing |
| Test executions | 35                                           |
| Passed          | 35                                           |
| Failed          | 0                                            |
| Pass rate       | 100%                                         |

## Verified scenarios

- Authentication and session handling
- Access restrictions for unauthenticated users
- Role-based access control
- Public quotation request form
- Handling of invalid quotation links
- Handling of invalid arrival confirmation links
- Employee access restrictions for work orders
- Employee access restrictions for other employees' time reports

## Improvement opportunities

- Implement a custom Swedish 404 page consistent with the
  application's visual design.
- Convert recurring manual test cases into automated
  integration and end-to-end tests.
- Extend security testing to server actions and direct
  API requests.

## Conclusion

All 35 manual test executions passed during this session,
including repeated verification of selected scenarios.

These results demonstrate successful behaviour within
the tested scenarios but do not constitute a comprehensive
security audit or guarantee production readiness.
