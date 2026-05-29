/**
 * Demo job positions — wired to demo departments via ref:hremp.dept_X.
 */
export default {
  model: 'hr_job_positions',
  noupdate: true,
  records: [
    { xmlid: 'hremp.job_ceo',          code: 'CEO',          title: 'Chief Executive Officer', departmentId: 'ref:hremp.dept_exec',    employmentType: 'full_time', workMode: 'on_site', seniorityLevel: 'principal', targetHeadcount: 1, state: 'closed' },
    { xmlid: 'hremp.job_cto',          code: 'CTO',          title: 'Chief Technology Officer',departmentId: 'ref:hremp.dept_exec',    employmentType: 'full_time', workMode: 'hybrid',  seniorityLevel: 'principal', targetHeadcount: 1, state: 'closed' },
    { xmlid: 'hremp.job_eng_senior',   code: 'ENG-SR',       title: 'Senior Software Engineer',departmentId: 'ref:hremp.dept_eng',     employmentType: 'full_time', workMode: 'remote',  seniorityLevel: 'senior',    targetHeadcount: 8, salaryMin: 110000, salaryMax: 160000, currencyCode: 'USD', state: 'open' },
    { xmlid: 'hremp.job_eng_mid',      code: 'ENG-MID',      title: 'Software Engineer',       departmentId: 'ref:hremp.dept_eng',     employmentType: 'full_time', workMode: 'remote',  seniorityLevel: 'mid',       targetHeadcount: 12, salaryMin: 75000, salaryMax: 105000, currencyCode: 'USD', state: 'open' },
    { xmlid: 'hremp.job_pm',           code: 'PM',           title: 'Product Manager',         departmentId: 'ref:hremp.dept_product', employmentType: 'full_time', workMode: 'hybrid',  seniorityLevel: 'mid',       targetHeadcount: 4, salaryMin: 95000, salaryMax: 135000, currencyCode: 'USD', state: 'open' },
    { xmlid: 'hremp.job_designer',     code: 'DSGN',         title: 'Product Designer',        departmentId: 'ref:hremp.dept_product', employmentType: 'full_time', workMode: 'remote',  seniorityLevel: 'mid',       targetHeadcount: 3, salaryMin: 80000, salaryMax: 120000, currencyCode: 'USD', state: 'open' },
    { xmlid: 'hremp.job_ae',           code: 'AE',           title: 'Account Executive',       departmentId: 'ref:hremp.dept_sales',   employmentType: 'full_time', workMode: 'on_site', seniorityLevel: 'mid',       targetHeadcount: 6, salaryMin: 70000, salaryMax: 100000, currencyCode: 'USD', state: 'open' },
    { xmlid: 'hremp.job_recruiter',    code: 'RCT',          title: 'Recruiter',               departmentId: 'ref:hremp.dept_hr',      employmentType: 'full_time', workMode: 'hybrid',  seniorityLevel: 'mid',       targetHeadcount: 2, salaryMin: 65000, salaryMax: 90000,  currencyCode: 'USD', state: 'open' },
    { xmlid: 'hremp.job_accountant',   code: 'ACC',          title: 'Accountant',              departmentId: 'ref:hremp.dept_finance', employmentType: 'full_time', workMode: 'on_site', seniorityLevel: 'mid',       targetHeadcount: 2, salaryMin: 60000, salaryMax: 85000,  currencyCode: 'USD', state: 'open' },
  ],
}
