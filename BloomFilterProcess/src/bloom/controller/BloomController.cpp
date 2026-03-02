#include "bloom/controller/BloomController.hpp"
#include "bloom/types.hpp"
#include "httplib.h"

#include <optional>
#include <string>

namespace
{

    void setBadRequest(httplib::Response &res, const char *message)
    {
        res.status = 400;
        res.set_content(message, "text/plain");
    }

    std::optional<std::string> getRequiredParam(const httplib::Params &params,
                                                const char *name,
                                                httplib::Response &res,
                                                const char *errorMessage)
    {
        auto it = params.find(name);
        if (it == params.end())
        {
            setBadRequest(res, errorMessage);
            return std::nullopt;
        }
        return it->second;
    }

    std::string serializePointers(const std::vector<Pointer> &pointers)
    {
        std::string body;
        for (size_t i = 0; i < pointers.size(); ++i)
        {
            if (i > 0)
                body += ",";
            body += std::to_string(pointers[i]);
        }
        body += "\n";
        return body;
    }

} // namespace

BloomController::BloomController(BloomService &service) : service_(service) {}

void BloomController::registerRoutes(httplib::Server &server)
{
    server.Post("/add", [this](const httplib::Request &req, httplib::Response &res)
                { handleAdd(req, res); });
    server.Get("/might-contain", [this](const httplib::Request &req, httplib::Response &res)
               { handleMightContain(req, res); });
    server.Post("/remove", [this](const httplib::Request &req, httplib::Response &res)
                { handleRemove(req, res); });
    server.Get("/point-query", [this](const httplib::Request &req, httplib::Response &res)
               { handlePointQuery(req, res); });
    server.Get("/range-query", [this](const httplib::Request &req, httplib::Response &res)
               { handleRangeQuery(req, res); });
}

void BloomController::handleAdd(const httplib::Request &req, httplib::Response &res)
{
    if (req.body.empty())
    {
        setBadRequest(res, "Missing request body\n");
        return;
    }
    service_.add(req.body);
    res.set_content("OK\n", "text/plain");
}

void BloomController::handleMightContain(const httplib::Request &req, httplib::Response &res)
{
    auto item = getRequiredParam(req.params, "item", res,
                                 "Missing 'item' query parameter\n");
    if (!item)
        return;
    bool found = service_.mightContain(*item);
    res.set_content(found ? "true\n" : "false\n", "text/plain");
}

void BloomController::handleRemove(const httplib::Request &req, httplib::Response &res)
{
    if (req.body.empty())
    {
        setBadRequest(res, "Missing request body\n");
        return;
    }
    service_.remove(req.body);
    res.set_content("OK\n", "text/plain");
}

void BloomController::handlePointQuery(const httplib::Request &req, httplib::Response &res)
{
    auto key = getRequiredParam(req.params, "key", res,
                                "Missing 'key' query parameter\n");
    if (!key)
        return;
    auto pointers = service_.pointQuery(*key);
    res.set_content(serializePointers(pointers), "text/plain");
}

void BloomController::handleRangeQuery(const httplib::Request &req, httplib::Response &res)
{
    auto from = getRequiredParam(req.params, "from", res,
                                 "Missing 'from' or 'to' query parameter\n");
    if (!from)
        return;
    auto to = getRequiredParam(req.params, "to", res,
                               "Missing 'from' or 'to' query parameter\n");
    if (!to)
        return;
    auto pointers = service_.rangeQuery(*from, *to);
    res.set_content(serializePointers(pointers), "text/plain");
}
