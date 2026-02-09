#include "bloom/dispatch/BloomRequestDispatcher.hpp"
#include "bloom/command/BloomCommands.hpp"

std::unique_ptr<ICommand> BloomRequestDispatcher::dispatch(
    const BloomRequest& request) const {
    switch (request.op) {
    case BloomRequest::Op::Add:
        return std::make_unique<AddCommand>(request.item);
    case BloomRequest::Op::Remove:
        return std::make_unique<RemoveCommand>(request.item);
    case BloomRequest::Op::MightContain:
        return std::make_unique<MightContainCommand>(request.item);
    case BloomRequest::Op::PointQuery:
        return std::make_unique<PointQueryCommand>(request.key);
    case BloomRequest::Op::RangeQuery:
        return std::make_unique<RangeQueryCommand>(request.from, request.to);
    }
    return nullptr;
}
