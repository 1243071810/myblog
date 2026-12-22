# 压测脚本：博客首页列表接口
# 跑法（基线与复压用完全相同的参数）：
#   python -m locust -f perf/locustfile.py --headless -u 200 -r 20 -t 60s -H http://localhost:3000 --csv perf/results/baseline
from locust import HttpUser, task, between


class BlogUser(HttpUser):
    wait_time = between(0, 0.05)

    @task
    def home(self):
        self.client.get("/api/posts?page=1&size=10", name="/api/posts 首页列表")
